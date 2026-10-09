using AIAPIStudio.Infrastructure; 
using AIAPIStudio.Application;
using Xunit;
namespace AIAPIStudio.UnitTests;
public class MappingTests
{
 [Fact] public void MissingRequiredFieldProducesError(){var s=new MappingService();var r=s.Apply("""{"a":"x"}""",[new MappingRule("$.missing","target",true)]);Assert.False(r.Success);}
 [Fact] public void UppercaseTransformationWorks(){var s=new MappingService();var r=s.Apply("""{"a":"abc"}""",[new MappingRule("$.a","target",true,null,"uppercase")]);Assert.Equal("ABC",r.Values["target"]);}
}